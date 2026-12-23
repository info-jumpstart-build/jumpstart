
using System;


namespace jumptest
{
   
    public interface IServerNodeTypeUserLogic : IServerNodeTypeLogic
    {
        // User-defined methods
    }

    public class ServerNodeTypeUserLogic : ServerNodeTypeLogic, IServerNodeTypeUserLogic
    {
        public ServerNodeTypeUserLogic()
        {
           
        }
        
    }
}

