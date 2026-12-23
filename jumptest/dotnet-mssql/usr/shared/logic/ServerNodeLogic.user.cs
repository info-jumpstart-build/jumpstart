
using System;


namespace jumptest
{
   
    public interface IServerNodeUserLogic : IServerNodeLogic
    {
        // User-defined methods
    }

    public class ServerNodeUserLogic : ServerNodeLogic, IServerNodeUserLogic
    {
        public ServerNodeUserLogic()
        {
           
        }
        
    }
}

