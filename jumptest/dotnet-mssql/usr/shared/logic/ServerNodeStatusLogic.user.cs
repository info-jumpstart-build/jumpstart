
using System;


namespace jumptest
{
   
    public interface IServerNodeStatusUserLogic : IServerNodeStatusLogic
    {
        // User-defined methods
    }

    public class ServerNodeStatusUserLogic : ServerNodeStatusLogic, IServerNodeStatusUserLogic
    {
        public ServerNodeStatusUserLogic()
        {
           
        }
        
    }
}

