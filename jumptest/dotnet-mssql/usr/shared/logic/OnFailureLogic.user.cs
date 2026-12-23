
using System;


namespace jumptest
{
   
    public interface IOnFailureUserLogic : IOnFailureLogic
    {
        // User-defined methods
    }

    public class OnFailureUserLogic : OnFailureLogic, IOnFailureUserLogic
    {
        public OnFailureUserLogic()
        {
           
        }
        
    }
}

